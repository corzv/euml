// Clientes del servidor, creados una vez por instancia de la función (se reusan entre invocaciones en caliente).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import Stripe from 'stripe';
import { Resend } from 'resend';
import { env } from './env';

let admin: SupabaseClient | null = null;
/** Supabase con la llave de servicio: salta RLS. Solo para lo que el navegador no puede hacer (planes, llaves, webhooks). */
export const supabaseAdmin = () =>
  (admin ??= createClient(env.supabaseUrl, env.supabaseServiceKey, { auth: { persistSession: false, autoRefreshToken: false } }));

let stripe: Stripe | null = null;
/** Stripe con fetch: el mismo código corre en Node, en Vercel y en cualquier runtime con la API web. */
export const stripeClient = () =>
  (stripe ??= new Stripe(env.stripeSecretKey, { httpClient: Stripe.createFetchHttpClient(), appInfo: { name: 'eUML' } }));

let resend: Resend | null = null;
/** Resend para los correos de la plataforma (server/email.ts los envía). */
export const resendClient = () => (resend ??= new Resend(env.resendApiKey));

/** Precios de los planes en Stripe, por su lookup key (scripts/stripe-setup.mjs los crea). */
export const PRICE_KEYS = { pro: 'euml_pro_monthly', team: 'euml_team_seat_monthly' } as const;
export type PaidPlan = keyof typeof PRICE_KEYS;
