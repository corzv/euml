// Envío de correos de la plataforma (avisos, invitaciones, diagramas compartidos) con Resend.
// Las plantillas concretas se agregan como funciones que arman { subject, html, text } y llaman a sendEmail.
import { resendClient, supabaseAdmin } from './clients.js';
import { HttpError } from './env.js';

/** Remitentes y a dónde llegan las respuestas. El dominio está verificado en Resend; los buzones se rutean en Cloudflare. */
const SENDERS = {
  notifications: { from: 'eUML <notifications@euml.dev>', replyTo: 'support@euml.dev' },
  billing: { from: 'eUML Billing <billing@euml.dev>', replyTo: 'billing@euml.dev' },
} as const;

export type EmailMessage = {
  /** notifications (por defecto): la plataforma. billing: avisos de cobro, con respuestas a billing@. */
  sender?: keyof typeof SENDERS;
  to: string | string[];
  subject: string;
  html: string;
  /** Versión en texto plano: mejora la entrega y la leen los clientes sin HTML. */
  text?: string;
  replyTo?: string | string[];
  /** Etiquetas para filtrar en el panel de Resend, p. ej. [{ name: 'type', value: 'diagram_share' }]. */
  tags?: { name: string; value: string }[];
  /** Evita envíos duplicados si la misma petición se reintenta (Resend la recuerda 24 h). */
  idempotencyKey?: string;
};

/** Los avisos cuyo contenido se guarda para verlo en el panel. Los que llevan un código o un enlace de acceso, nunca. */
const KEPT = new Set(['plan_active', 'payment_failed', 'plan_granted', 'account_suspended', 'account_restored', 'mfa_email_on', 'mfa_email_off']);

/** Envía un correo y devuelve su id en Resend. Lanza HttpError si Resend lo rechaza. */
export async function sendEmail(msg: EmailMessage): Promise<string> {
  const sender = SENDERS[msg.sender ?? 'notifications'];
  const { data, error } = await resendClient().emails.send(
    {
      from: sender.from,
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      replyTo: msg.replyTo ?? sender.replyTo,
      // La llave es la misma en local y en producción: la etiqueta env los separa en el panel de Resend.
      tags: [{ name: 'env', value: process.env.VERCEL_ENV ?? 'development' }, ...(msg.tags ?? [])],
    },
    msg.idempotencyKey ? { idempotencyKey: msg.idempotencyKey } : undefined,
  );
  if (error || !data) throw new HttpError(502, 'email_send_failed', error?.message);
  // Para el panel: el estado (entregado, rebotó...) lo completan los webhooks de Resend (routes/resend-webhook.ts).
  const to = Array.isArray(msg.to) ? msg.to[0] : msg.to;
  const type = msg.tags?.find((t) => t.name === 'type')?.value ?? null;
  await supabaseAdmin().from('email_log').upsert({
    id: data.id, to_email: to, sender: msg.sender ?? 'notifications', subject: msg.subject.slice(0, 300),
    type,
  }, { onConflict: 'id', ignoreDuplicates: true }).then(({ error: e }) => { if (e) console.error('[email] log', e.message); });
  if (type && KEPT.has(type)) {
    await supabaseAdmin().from('email_bodies').upsert({ id: data.id, html: msg.html, text: msg.text ?? null }, { onConflict: 'id', ignoreDuplicates: true })
      .then(({ error: e }) => { if (e) console.error('[email] body', e.message); });
  }
  return data.id;
}

/** Escapa texto del usuario antes de meterlo en el HTML de un correo. */
export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
