// Cliente de Supabase del navegador. Sin VITE_SUPABASE_URL el editor funciona como siempre, solo en este navegador.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'euml.auth' } })
  : null;

/** ¿Hay nube configurada? Si no, nada de cuentas: todo vive en este navegador. */
export const cloudEnabled = supabase !== null;
