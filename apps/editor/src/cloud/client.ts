// Cliente de Supabase del navegador. Sin VITE_SUPABASE_URL el editor funciona como siempre, solo en este navegador.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** El error con que vuelve Google, GitHub o un enlace de correo (se canceló, venció…), por query o por hash. Se lee antes
 *  de crear el cliente, que limpia la URL. */
export const authError = (() => {
  const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ''));
  const p = q.has('error') ? q : h.has('error') ? h : null;
  return p ? { code: p.get('error_code') ?? p.get('error')!, denied: p.get('error') === 'access_denied' && !/otp/.test(p.get('error_code') ?? ''), message: p.get('error_description') ?? '' } : null;
})();

export const supabase: SupabaseClient | null = url && key
  ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce', storageKey: 'euml.auth' } })
  : null;

/** ¿Hay nube configurada? Si no, nada de cuentas: todo vive en este navegador. */
export const cloudEnabled = supabase !== null;
