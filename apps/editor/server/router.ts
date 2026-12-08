// Todas las rutas de /api en una sola función de Vercel: en el plan gratuito cuenta cada función, y así la API pública
// y el MCP se agregan como rutas nuevas sin crear funciones. Los manejadores usan Request y Response de la API web,
// así que corren igual en Vercel, en el dev server de Vite (vite.config.ts) o en otro proveedor.
import { HttpError } from './env.js';
import { corsHeaders, json } from './http.js';
import { checkout, portal, seats } from './routes/billing.js';
import { emailInvitation } from './routes/invitations.js';
import { createKey } from './routes/keys.js';
import { disableEmailMfa, mfaStatus, removeTotp, sendEmailCode, verifyEmailCode } from './routes/mfa.js';
import { createShare, openShare, revokeShare, saveShared, shareLinks, sharePage } from './routes/share.js';
import { stripeWebhook } from './routes/stripe-webhook.js';
import { resendWebhook } from './routes/resend-webhook.js';
import * as admin from './routes/admin.js';
import { ingest, logRequest } from './track.js';

type Handler = (req: Request) => Promise<Response> | Response;
const routes: Record<string, Partial<Record<string, Handler>>> = {
  '/api/health': { GET: () => json({ ok: true, service: 'euml-api' }) },
  '/api/billing/checkout': { POST: checkout },
  '/api/billing/portal': { POST: portal },
  '/api/billing/seats': { POST: seats },
  '/api/stripe/webhook': { POST: stripeWebhook },
  '/api/keys': { POST: createKey },
  '/api/invitations/email': { POST: emailInvitation },
  '/api/mfa/status': { POST: mfaStatus },
  '/api/mfa/email/send': { POST: sendEmailCode },
  '/api/mfa/email/verify': { POST: verifyEmailCode },
  '/api/mfa/email/disable': { POST: disableEmailMfa },
  '/api/mfa/totp/remove': { POST: removeTotp },
  // Links para compartir: /s/<id> llega a share/page (vercel.json), que sirve el editor con los metadatos para las redes.
  '/api/share/links': { POST: shareLinks },
  '/api/share/create': { POST: createShare },
  '/api/share/revoke': { POST: revokeShare },
  '/api/share/open': { POST: openShare },
  '/api/share/save': { POST: saveShared },
  '/api/share/page': { GET: sharePage },
  // Analítica propia: la landing (por su api/e.ts) y el editor mandan aquí sus visitas y eventos.
  '/api/e': { POST: ingest },
  '/api/resend/webhook': { POST: resendWebhook },
  // Super admin (admin.euml.dev).
  '/api/admin/me': { POST: admin.adminMe },
  '/api/admin/overview': { POST: admin.adminOverview },
  '/api/admin/traffic': { POST: admin.adminTraffic },
  '/api/admin/editor': { POST: admin.adminEditor },
  '/api/admin/api': { POST: admin.adminApi },
  '/api/admin/emails': { POST: admin.adminEmails },
  '/api/admin/users': { POST: admin.adminUsers },
  '/api/admin/user': { POST: admin.adminUser },
  '/api/admin/user/ban': { POST: admin.banUser },
  '/api/admin/user/delete': { POST: admin.deleteUser },
  '/api/admin/user/signout': { POST: admin.signOutUser },
  '/api/admin/grant': { POST: admin.grantPlan },
  '/api/admin/grant/revoke': { POST: admin.revokeGrant },
  '/api/admin/keys/revoke': { POST: admin.revokeKey },
  '/api/admin/admins': { POST: admin.admins },
  '/api/admin/alerts': { POST: admin.alerts },
  '/api/admin/settings': { POST: admin.settings },
  '/api/admin/audit': { POST: admin.auditLog },
  // Reservadas: el servidor MCP (Streamable HTTP) y la API pública v1 entran aquí con llaves de api_keys.
  '/api/mcp': { POST: () => json({ error: 'not_implemented', message: 'El servidor MCP llega pronto.' }, 501) },
};

export async function handle(req: Request): Promise<Response> {
  const cors = corsHeaders(req);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  // En Vercel la ruta llega en ?__path (vercel.json); en el dev server de Vite, tal cual en la URL.
  const url = new URL(req.url);
  const rewritten = url.searchParams.get('__path');
  const path = (rewritten !== null ? `/api/${rewritten}` : url.pathname).replace(/\/+$/, '') || '/';
  const route = routes[path];
  const fn = route?.[req.method];
  const t0 = performance.now();
  // Cada llamada queda en el registro del panel (menos la analítica y el chequeo de salud), después de responder.
  const log = (status: number, error?: string) => {
    if (path !== '/api/e' && path !== '/api/health') logRequest(req, route ? path : '/api/(unknown)', status, performance.now() - t0, error);
  };
  try {
    if (!route) throw new HttpError(404, 'not_found');
    if (!fn) throw new HttpError(405, 'method_not_allowed');
    const res = await fn(req);
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    log(res.status);
    return res;
  } catch (e) {
    if (e instanceof HttpError) {
      if (e.status >= 500) console.error(`[api] ${req.method} ${path}: ${e.code}`, e.message);
      log(e.status, e.code);
      return json({ error: e.code, message: e.message }, e.status, cors);
    }
    console.error(`[api] ${req.method} ${path}`, e);
    log(500, 'internal_error');
    return json({ error: 'internal_error' }, 500, cors);
  }
}
