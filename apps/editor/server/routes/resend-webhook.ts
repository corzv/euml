// Webhook de Resend: el estado de cada correo (entregado, rebotó, spam, abierto...) para el panel de admin.
// Resend firma con Svix: HMAC-SHA256 de "<svix-id>.<svix-timestamp>.<cuerpo>" con el secreto whsec_ (en base64).
import { supabaseAdmin } from '../clients.js';
import { HttpError } from '../env.js';
import { json } from '../http.js';

const b64 = (bytes: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function verify(req: Request, body: string) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(500, 'server_misconfigured', 'Falta RESEND_WEBHOOK_SECRET.');
  const id = req.headers.get('svix-id'), ts = req.headers.get('svix-timestamp'), sigs = req.headers.get('svix-signature');
  if (!id || !ts || !sigs) throw new HttpError(400, 'missing_signature');
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) throw new HttpError(400, 'stale_signature');
  const key = await crypto.subtle.importKey('raw', unb64(secret.replace(/^whsec_/, '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = b64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${id}.${ts}.${body}`)));
  if (!sigs.split(' ').some((s) => s.split(',')[1] === want)) throw new HttpError(400, 'invalid_signature');
}

/** POST /api/resend/webhook */
export async function resendWebhook(req: Request) {
  const body = await req.text();
  await verify(req, body);
  const ev = JSON.parse(body) as { type?: string; created_at?: string; data?: { email_id?: string } & Record<string, unknown> };
  if (!ev.type?.startsWith('email.') || !ev.data?.email_id) return json({ received: true, ignored: ev.type });
  const { data, error } = await supabaseAdmin().rpc('email_event', {
    eid: ev.data.email_id, typ: ev.type, at_: ev.created_at ?? new Date().toISOString(), payload: ev.data,
  });
  if (error) throw new HttpError(500, 'email_event_failed', error.message);
  // La cuenta de Resend la comparten otros proyectos: sus correos no se guardan (la base devuelve null).
  return json(data === null ? { received: true, ignored: 'not_euml' } : { received: true });
}
