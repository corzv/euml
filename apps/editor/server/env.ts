// Variables del servidor. Solo existen en la función de Vercel (y en el dev server de Vite, que las carga de .env):
// nunca llegan al navegador porque no llevan el prefijo VITE_.

const read = (name: string) => {
  const v = process.env[name];
  if (!v) throw new HttpError(500, 'server_misconfigured', `Falta la variable ${name} en el servidor.`);
  return v;
};

export const env = {
  get supabaseUrl() { return read('SUPABASE_URL'); },
  get supabaseServiceKey() { return read('SUPABASE_SERVICE_ROLE_KEY'); },
  get stripeSecretKey() { return read('STRIPE_SECRET_KEY'); },
  get stripeWebhookSecret() { return read('STRIPE_WEBHOOK_SECRET'); },
  get resendApiKey() { return read('RESEND_API_KEY'); },
  /** Remitente de los correos. El dominio tiene que estar verificado en Resend (Domains). */
  get emailFrom() { return process.env.EMAIL_FROM ?? 'eUML <notifications@euml.dev>'; },
  /** Remitente de los avisos de cobro (pago fallido, renovación, asientos). */
  get emailFromBilling() { return process.env.EMAIL_FROM_BILLING ?? 'eUML Billing <billing@euml.dev>'; },
  /** A dónde llegan las respuestas. Opcional. */
  get emailReplyTo() { return process.env.EMAIL_REPLY_TO || undefined; },
  /** URL pública del editor, para volver de Stripe. */
  get appUrl() { return (process.env.APP_URL ?? 'http://localhost:5173').replace(/\/$/, ''); },
  /** Orígenes que pueden llamar a la API desde el navegador (el editor y el sitio). */
  get allowedOrigins() {
    return (process.env.ALLOWED_ORIGINS ?? 'http://localhost:5173,http://localhost:4321').split(',').map((s) => s.trim()).filter(Boolean);
  },
};

/** Error con su estado HTTP y un código estable en inglés que el editor traduce. */
export class HttpError extends Error {
  constructor(public status: number, public code: string, message?: string) {
    super(message ?? code);
  }
}
